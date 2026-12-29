import { useState } from 'react';
import { api } from '@/utils/axios.config';
import { toast } from '@/components/ui/use-toast';
import {
  UseCreateCodingQuestionReturn,
  CreateCodingQuestionData,
  CreatedCodingQuestion,
} from './hookType';
import { useParams } from 'next/navigation';

export const useCreateCodingQuestion = (): UseCreateCodingQuestionReturn => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { organizationId } = useParams()
  const orgId = Number(organizationId)

  const createQuestion = async (
    data: CreateCodingQuestionData
  ): Promise<CreatedCodingQuestion | null> => {
    try {
      setLoading(true);
      setError(null);

      const response = await api.post(`codingPlatform/${orgId}/create-question`, data);

      // The new question's ID is needed to add its test cases next.
      const createdQuestion: CreatedCodingQuestion | undefined = response.data?.data;
      if (!createdQuestion?.id) {
        throw new Error('The question was saved, but the server did not return its ID. Please reload the list.');
      }

      toast.success({
        title: 'Success',
        description: 'Question Created Successfully',
      });

      return createdQuestion;
    } catch (err: any) {
      const errorMessage = err?.response?.data?.message || err?.message || 'An error occurred';
      setError(errorMessage);

      toast.error({
        title: 'Error',
        description: errorMessage,
      });

      return null;
    } finally {
      setLoading(false);
    }
  };

  return {
    createQuestion,
    loading,
    error,
  };
};
